export type logFormatInfo = {
    host?: string;
    ip?: string;
    username?: string;
    request?: string;
    rescode?: string;
    resbytes?: string;
    useragent?: string;
    forward?: string;
}
let expectedFields = [
    "host",
    "ip",
    "username",
    "request",
    "rescode",
    "resbytes",
    "useragent",
    "forward",
]

export function LogFormat(fmtstring:string, logInfo:logFormatInfo, ignoreFormatting?:boolean): string {
    let outstring = fmtstring;
    let keys = Object.keys(logInfo);

    // if format type is "any", just go in order
    if(ignoreFormatting) {
        outstring = "";
        for(let i=0; i < expectedFields.length; i++) {
            let field = expectedFields[i];
    
            if(keys.includes(field)) {
                //performed manual check here
                //@ts-ignore
                outstring += logInfo[field];
            } else {
                outstring += '-';
            } 
        }
    } else {
        for(let i=0; i < expectedFields.length; i++) {
            let field = expectedFields[i];
    
            if(keys.includes(field)) {
                //performed manual check here
                //@ts-ignore
                outstring = outstring.replace(`$${field}`, logInfo[field]);
            } else {
                outstring = outstring.replace(`$${field}`, '-');
            } 
        }
    }

    return outstring;
}