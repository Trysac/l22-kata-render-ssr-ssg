// Build-time constants and asset imports the bundlers provide (Vite, Astro, React Router).
interface ImportMetaEnv {
  readonly BASE_URL: string;
  readonly VARIANT?: string;
  readonly VITE_CSR_API?: string;
  readonly VITE_SITE_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
declare module '*.css';
declare module '*.css?url' {
  const url: string;
  export default url;
}
