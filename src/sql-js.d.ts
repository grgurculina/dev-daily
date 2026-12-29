declare module 'sql.js/dist/sql-wasm-browser.js' {
  const init: (config: { locateFile: (file: string) => string }) => Promise<unknown>;
  export default init;
}
