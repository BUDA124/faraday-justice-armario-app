declare module "onnxruntime-web" {
  export interface WasmEnv {
    numThreads?: number;
    proxy?: boolean;
    wasmPaths?: string | { mjs?: string; wasm?: string };
  }

  export const env: {
    wasm: WasmEnv;
    debug?: boolean;
    logLevel?: string;
  };

  export class Tensor {
    readonly dims: readonly number[];
    readonly data: Float32Array | Uint8Array | Int32Array;
    constructor(
      type: "float32" | "uint8" | "int32",
      data: Float32Array | Uint8Array | Int32Array,
      dims: readonly number[]
    );
  }

  export interface SessionOptions {
    executionProviders?: string[];
    graphOptimizationLevel?: "disabled" | "basic" | "extended" | "all";
  }

  export class InferenceSession {
    readonly inputNames: readonly string[];
    readonly outputNames: readonly string[];
    static create(
      model: Uint8Array | ArrayBuffer,
      options?: SessionOptions
    ): Promise<InferenceSession>;
    run(feeds: Record<string, Tensor>): Promise<Record<string, Tensor>>;
  }
}

declare module "onnxruntime-web/wasm" {
  export * from "onnxruntime-web";
}
