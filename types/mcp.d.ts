declare module '@modelcontextprotocol/sdk/server' {
  export class Server {
    constructor(config: any, options: any);
    connect(transport: any): Promise<void>;
    setRequestHandler(schema: any, handler: (request: any, extra?: any) => any | Promise<any>): void;
    // Back-compat for earlier attempts
    tool?(name: string, options: any): void;
    start?(): Promise<void>;
  }
}

declare module '@modelcontextprotocol/sdk/server/stdio' {
  export class StdioServerTransport {
    constructor();
  }
}

declare module '@modelcontextprotocol/sdk/types' {
  export const CallToolRequestSchema: any;
  export const CompatibilityCallToolResultSchema: any;
  export const ListToolsRequestSchema: any;
  export const ListToolsResultSchema: any;
}
