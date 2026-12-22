-- Block references are no longer supported. Replace each one with a copy of
-- the block it shows, and keep the original notes in a backup table.

-- The API doesn't expose this schema, and only its owner can use it.
create schema if not exists backups;

create table if not exists backups.block_reference_notes (
  note_id uuid primary key references public.notes(id) on delete cascade,
  content jsonb not null,
  backed_up_at timestamptz not null default now()
);

alter table backups.block_reference_notes enable row level security;

-- Copied blocks can't keep the ids of the blocks nested in the original.
create or replace function pg_temp.without_ids(node jsonb)
returns jsonb
language plpgsql
as $$
begin
  if jsonb_typeof(node->'children') = 'array' then
    node := jsonb_set(node, '{children}', (
      select coalesce(jsonb_agg(pg_temp.without_ids(child) order by i), '[]')
      from jsonb_array_elements(node->'children') with ordinality c(child, i)
    ));
  end if;
  return node - 'id';
end;
$$;

create or replace function pg_temp.convert_block_references(
  node jsonb,
  parent_type text,
  owner_id uuid,
  in_public_note boolean,
  depth int default 0
)
returns jsonb
language plpgsql
as $$
declare
  is_in_list boolean := coalesce(parent_type in ('bulleted-list', 'numbered-list'), false);
  source jsonb := node;
  result jsonb;
  hops int := 0;
begin
  if node->>'type' is distinct from 'block-reference' then
    if jsonb_typeof(node->'children') = 'array' then
      node := jsonb_set(node, '{children}', (
        select coalesce(jsonb_agg(
          pg_temp.convert_block_references(
            child, node->>'type', owner_id, in_public_note, depth
          ) order by i
        ), '[]')
        from jsonb_array_elements(node->'children') with ordinality c(child, i)
      ));
    end if;
    return node;
  end if;

  -- Find the original block. A reference can point to another reference, and
  -- the limits stop references that point back to themselves.
  while source->>'type' = 'block-reference' loop
    hops := hops + 1;
    if hops > 10 or depth > 2 then
      source := null;
      exit;
    end if;

    -- Published pages don't show blocks from private notes, so a public note
    -- must not get a copy of one.
    source := (
      select b.block
      from block_reference_sources b
      where b.user_id = owner_id
        and b.block_id = source->>'blockId'
        and (b.is_public or not in_public_note)
      order by b.note_id
      limit 1
    );
  end loop;

  if source is not null then
    result := pg_temp.without_ids(
      pg_temp.convert_block_references(
        source, parent_type, owner_id, in_public_note, depth + 1
      )
    );
  else
    -- The original is gone, so use the text saved in the reference. Published
    -- pages show an error in place of that text, so leave it out of public notes.
    result := jsonb_build_object(
      'type', 'paragraph',
      'children', case
        when in_public_note or coalesce(node->'children', '[]') = '[]'
          then '[{"text": ""}]'::jsonb
        else node->'children'
      end
    );
  end if;

  if is_in_list and result->>'type' in ('paragraph', 'heading-one', 'heading-two', 'heading-three') then
    result := jsonb_set(result, '{type}', '"list-item"');
  elsif not is_in_list and result->>'type' = 'list-item' then
    result := jsonb_set(result, '{type}', '"paragraph"');
  end if;

  return result || jsonb_build_object(
    'id', coalesce(node->>'id', gen_random_uuid()::text)
  );
end;
$$;

-- One block, so that a failure rolls back every note.
do $$
declare
  has_reference constant jsonpath := 'strict $.** ? (@.type == "block-reference")';
begin
  perform set_config('lock_timeout', '10s', true);

  -- Keep each note's "last modified" time. This also blocks writes to notes
  -- until the conversion is done.
  alter table public.notes disable trigger set_timestamp;

  insert into backups.block_reference_notes (note_id, content)
  select id, content
  from public.notes
  where content @? has_reference
  on conflict (note_id) do nothing;

  drop table if exists pg_temp.block_reference_sources;
  create temp table block_reference_sources as
  select
    n.user_id,
    n.id as note_id,
    n.visibility = 'public' as is_public,
    block->>'id' as block_id,
    block
  from public.notes n
  cross join lateral jsonb_path_query(
    n.content, 'strict $.** ? (exists(@.id) && exists(@.type))'
  ) block
  where n.user_id in (
      select user_id from public.notes where content @? has_reference
    )
    and block->>'type' not in ('bulleted-list', 'numbered-list', 'link', 'note-link', 'tag');
  create index on block_reference_sources (user_id, block_id);

  update public.notes n
  set content = (
    select jsonb_agg(
      pg_temp.convert_block_references(
        block, null, n.user_id, n.visibility = 'public'
      ) order by i
    )
    from jsonb_array_elements(n.content) with ordinality c(block, i)
  )
  where n.content @? has_reference;

  if exists (select 1 from public.notes where content @? has_reference) then
    raise exception 'Some notes still contain block references';
  end if;

  drop table block_reference_sources;
  alter table public.notes enable trigger set_timestamp;
end;
$$;
