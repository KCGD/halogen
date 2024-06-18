import { StreamTransformer, TransformerCallback } from "../../streamTransform/streamTransform";


export default new StreamTransformer(BaseTransformer, {});


function BaseTransformer(chunk:any, encofing:any, callback:TransformerCallback): void {
    /**
     * Basic passthrough transformer. Does not modify data
     */
    callback(chunk);
}