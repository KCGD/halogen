var fs = require('fs');
var arch_any = require('./arch_any');
var debian_aarch64 = require('./debian_aarch64')

var package = JSON.parse(fs.readFileSync('./testpackage.json'))

console.log(package);

var o = debian_aarch64(package);
console.log(o);
fs.writeFileSync("testoutput", o);