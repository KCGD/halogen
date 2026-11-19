/**
 * Run configured CGI executables.
 */
import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModuleOpts, Next } from "../halogenModule";

import { HTTPMethodEnum } from "../../config2/siteConfig";
import { existsSync } from "fs";
import { execSync, spawn } from "child_process";
import type { ChildProcessByStdio } from "child_process";
import type { Readable } from "stream";
import { Log } from "../../util/debug";

const MAX_WORKER_CGI_PROCESSES = 8;
const CGI_PARAMETER_BLACKLIST = [
    "PATH", "PATHEXT", "COMSPEC", "SYSTEMROOT", "HOME", "USERPROFILE", "XDG_CONFIG_HOME",
    "LD_PRELOAD", "LD_LIBRARY_PATH", "LD_AUDIT",
    "DYLD_INSERT_LIBRARIES", "DYLD_LIBRARY_PATH", "DYLD_FALLBACK_LIBRARY_PATH",
    "DYLD_FRAMEWORK_PATH", "DYLD_FALLBACK_FRAMEWORK_PATH", "GCONV_PATH",
    "BASH_ENV", "ENV", "SHELLOPTS", "BASHOPTS", "IFS",
    "NODE_OPTIONS", "NODE_PATH", "NODE_V8_COVERAGE", "NODE_EXTRA_CA_CERTS",
    "PYTHONHOME", "PYTHONPATH", "PYTHONSTARTUP", "PYTHONINSPECT",
    "PERL5OPT", "PERL5LIB", "PERLLIB", "RUBYOPT", "RUBYLIB",
    "PHPRC", "PHP_INI_SCAN_DIR",
    "JAVA_TOOL_OPTIONS", "JDK_JAVA_OPTIONS", "_JAVA_OPTIONS", "CLASSPATH",
    "SSL_CERT_FILE", "SSL_CERT_DIR", "OPENSSL_CONF", "OPENSSL_MODULES"
];
let activeWorkerCgiProcesses = 0;

function CGI(request: Request, next?: Next): void {
	request.timings.push(["CGI", new Date()]);
    if(!request.site?.cgi_strict) {
        next ? next(request) : null;
        return;
    }

    /**
     * Test CGI path
     */
    let cgi_conf = request.site.cgi_strict;
    const cgi_test_url = request.explicitHeaders.pathname;
    if(typeof cgi_conf[cgi_test_url] === "undefined") {
        // CGI path not matched
        next ? next(request) : null;
        return;
    }

    /**
     * Test CGI Method
     */
    const cgi_methods = cgi_conf[cgi_test_url];
    const method = request.req.method 
        ? request.req.method.toLocaleUpperCase() as HTTPMethodEnum
        : undefined;

    if(!method || typeof cgi_methods[method] === "undefined") {
        // CGI Method not supplied
        request.terminate(404);
        return;
    }

    if(activeWorkerCgiProcesses >= MAX_WORKER_CGI_PROCESSES) {
        request.terminate(503);
        return;
    }

    const { exec: cgi_script, parameters, args } = cgi_methods[method];
    if(!existsSync(cgi_script)) {
        request.logger({
            forward: `CGI@${cgi_script}`,
            host: request.explicitHeaders.host,
            ip: request.explicitHeaders.ip,
            request: request.explicitHeaders.url,
            resbytes: "0",
            rescode: "404",
            useragent: request.explicitHeaders.useragent
        });

        request.terminate(500);
        return;
    }

    let responseClosed = false;
    const handleSpawnError = (error: unknown): void => {
        Log("E", false, `Failed to spawn CGI process on site ${request.site?.name}: ${method}@${cgi_test_url}`);
        console.error(error);
        if(responseClosed || request.res.headersSent || request.res.writableEnded)
            return;

        request.logger({
            forward: `CGI@${cgi_script}`,
            host: request.explicitHeaders.host,
            ip: request.explicitHeaders.ip,
            request: request.explicitHeaders.url,
            resbytes: "0",
            rescode: "500",
            useragent: request.explicitHeaders.useragent
        });

        request.terminate(500);
    };

    let cgi_process: ChildProcessByStdio<null, Readable, null>;
    try {
        const parsed = new URL(request.explicitHeaders.url, "http://localhost");
        const cgiparams: NodeJS.ProcessEnv = Object.create(null);
        if (parameters) {
            for(const [name, value] of parsed.searchParams) {
                if(parameters.includes(name) && name.length > 0 && !/[=\0]/.test(name))
                    cgiparams[name.toUpperCase()] = value;
            }

            for(const name of CGI_PARAMETER_BLACKLIST)
                delete cgiparams[name.toUpperCase()];
        }

        cgi_process = spawn(
            cgi_script,
            args ?? [],
            {
                env: parameters ? cgiparams : {},
                stdio: ["ignore", "pipe", "ignore"]
            }
        );
    } catch (error) {
        handleSpawnError(error);
        return;
    }

    activeWorkerCgiProcesses++;

    const stopChild = (): void => {
        responseClosed = true;
        if(cgi_process.pid === undefined || cgi_process.exitCode !== null || cgi_process.signalCode !== null)
            return;
        try {
            cgi_process.kill();
        } catch (error) {
            Log("E", false, `Failed to stop CGI process on site ${request.site?.name}: ${method}@${cgi_test_url}`);
            console.error(error);
        }
    };

    cgi_process.on("error", (error) => {
        if(cgi_process.pid === undefined) {
            handleSpawnError(error);
            return;
        }
        Log("E", false, `CGI process error on site ${request.site?.name}: ${method}@${cgi_test_url}`);
        console.error(error);
    });
    cgi_process.once("close", () => {
        activeWorkerCgiProcesses--;
        request.res.removeListener("close", stopChild);
    });
    request.res.once("close", stopChild);
    cgi_process.once("spawn", () => {
        cgi_process.stdout.pipe(request.res);
    });
}

export default {
	run: CGI,
	isSource: false,
	isSync: false,
	name: "CGI",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
