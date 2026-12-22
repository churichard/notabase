import { getDefaultEditorValue } from 'editor/constants';
import normalize from './normalize';
import deserialize, { OptionType } from './deserialize';
import { MdastNode } from './types';

export default function remarkToSlate(opts?: OptionType) {
  const compiler = (
    node: { children: Array<MdastNode> },
    source: { toString(): string }
  ) => {
    // Normalize to conform to Notabase's slate schema
    const normalizedNode = normalize(node, String(source));

    if (!normalizedNode.children) {
      return getDefaultEditorValue();
    }

    // Deserialize MdastNode into slate document
    const slateContent = normalizedNode.children.flatMap((c) =>
      deserialize(c, opts)
    );

    return slateContent;
  };

  // oxlint-disable-next-line typescript/ban-ts-comment
  // @ts-ignore
  this.Compiler = compiler;
}
