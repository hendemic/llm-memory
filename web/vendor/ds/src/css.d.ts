// Components import their scoped stylesheets as side-effect imports for bundlers
// (Vite, webpack, ...) to process; there's no type information to check.
declare module "*.css";
