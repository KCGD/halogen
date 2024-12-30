export type logFormatInfo = {
    host?: string;
    username?: string;
    time?: string;
    request?: string;
    rescode?: string;
    resbytes?: string;
    useragent?: string;
    forward?: string;
}
let expectedFields = [
    "host",
    "username",
    "time",
    "request",
    "rescode",
    "resbytes",
    "useragent",
    "forward",
]

export function LogFormat(fmtstring:string, logInfo:logFormatInfo): string {
    let keys = Object.keys(logInfo);
    for(let i=0; i < expectedFields.length; i++) {
        let field = expectedFields[i];

        if(keys.includes(field)) {
            //performed manual check here
            //@ts-ignore
            fmtstring.replace(`$${field}`, absString(logInfo[field]));
        } else {
            fmtstring.replace(`$${field}`, '-');
        } 
    }

    return fmtstring;
}