export const PAGES = {
    ERROR: page_error
}

function page_error(code:string, summary:string, message:string): string {
    return `
    <!DOCTYPE html>
    <head>
        <title>${code} -- ${summary}</title>
        <style>
            body {
                background-color: white;
            }
            h1, h2, p {
                width: 100%;
                text-align: center;
                color: black;
            }
        </style>
    </head>
    <body>
        <h1>${code} -- ${summary}</h1>        
        <hr/>
        <p>${message}</p>
    </body>
    `;
}