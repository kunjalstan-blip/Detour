import { jsx, jsxs, Fragment } from './jsx-runtime';
export { Fragment };
export const jsxDEV = (t: never, p: never, k: never, many: boolean) => (many ? jsxs : jsx)(t, p, k);
