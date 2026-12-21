import '@testing-library/jest-dom';
import '__mocks__/ResizeObserver';
import '__mocks__/zustand/vanilla';

// Mocked here rather than in moduleNameMapper: next/jest rewrites imports
// using tsconfig paths, so the same module can be imported by different
// specifiers.
jest.mock('lib/supabase', () => jest.requireActual('__mocks__/supabase'));
jest.mock('lib/serviceWorker', () =>
  jest.requireActual('__mocks__/serviceWorker')
);
