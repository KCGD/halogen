export function tableHeader(): string {
    return `
        <tr><th valign="top"></th><th><a>Name</a></th><th><a>Last modified</a></th><th><a>Size</a></th><th><a>Description</a></th></tr>\n
    `
}

export function tableContent(href:string, filename:string, mtime:string, size:string): string {
    //<img src="/icons/unknown.gif" alt="[   ]">

    return `<tr><td valign="top"></td><td><a href="${href}">${filename}</a></td><td align="right">${mtime}  </td><td align="right">${size}</td><td>&nbsp;</td></tr>\n`;
}

/**
 * convert file size in bytes to human-readable file size.
 * source: https://stackoverflow.com/a/20732091/13307600
 * @param size 
 * @returns 
 */
export function humanFileSize(size: number): string {
    var i = size == 0 ? 0 : Math.floor(Math.log(size) / Math.log(1024));
    return +((size / Math.pow(1024, i)).toFixed(2)) * 1 + ' ' + ['B', 'kB', 'MB', 'GB', 'TB'][i];
}