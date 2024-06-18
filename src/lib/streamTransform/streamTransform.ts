import { Transform, TransformOptions } from "stream";

export interface Transformer {(chunk:any, encoding:any, callback:TransformerCallback): void};
export interface TransformerCallback {(chunk:any): void};

export class StreamTransformer extends Transform {
    transformer:Transformer
    
    constructor(transformer:Transformer, options:TransformOptions) {
        super(options);
        this.transformer = transformer;
    }

    //define transform function
    _transform(chunk:any, encoding:any, callback:any) {
        // this.push(chunk);
        //callback(null, chunk);
        this.transformer(chunk, encoding, (transformChunk) => {
            this.push(transformChunk);
            callback();
        })
    }
}