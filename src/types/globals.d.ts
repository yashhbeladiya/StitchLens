// Hermes (React Native's JS engine) provides these globals at runtime,
// but TypeScript's ECMAScript libs don't include them.
declare function atob(data: string): string;
declare function btoa(data: string): string;
