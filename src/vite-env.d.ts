/// <reference types="vite/client" />

declare module '*?optimized' {
  const url: string;
  export default url;
}

declare module '*.jpg' {
  const content: string;
  export default content;
}

declare module '*.jpeg' {
  const content: string;
  export default content;
}

declare module '*.webp' {
  const content: string;
  export default content;
}
