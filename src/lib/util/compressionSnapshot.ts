import { execSync } from "child_process";
import { existsSync, mkdirSync, statSync, unlinkSync, writeFileSync } from "fs";
import { join } from "path";
import { CompressionMetric, CompressionMetricComparator, LogParameters } from "../config2/halogenConfig";
import { GetFullDate, Log } from "./debug";
import { time_diff_days, time_diff_hours, time_diff_minutes, time_diff_months, time_diff_years } from "./diffs";

export function InitCompressionSnapshot(log:LogParameters): void {
    if(!log.compression) {
        // no logging compression set.
        return;
    }

    //let metric:CompressionMetricParams = {} as CompressionMetricParams;
    let metric: {
        metric: CompressionMetric,
        comparator: CompressionMetricComparator,
        value: number,
    } = {
        metric: "" as CompressionMetric,
        comparator: "" as CompressionMetricComparator,
        value: 0
    }
    // validation stuff
    // TODO: MOVE THIS TO PARSER / VALIDATOR
    // Should be compared against config schema, not evaluated in runtime.
    if(!log.compression.check_interval_S) {
        throw new Error(`Snapshot interval not defined.`);
    }
    if(!Number.isInteger(parseInt(log.compression.check_interval_S))) {
        throw new Error(`Invalid value for snapshot interval: ${log.compression.check_interval_S}`);
    }

    if(!log.compression.command) {
        throw new Error(`Snapshot command not defined.`);
    }

    if(!log.compression.metric) {
        throw new Error(`Snapshot metric not defined.`);
    }

    // parse metric
    let metricParams = log.compression.metric.split(" ");
    if(metricParams.length !== 3) {
        throw new Error(`Not enough parameters in metric parameters: ${log.compression.metric}`);
    }
    metric.metric = metricParams[0] as CompressionMetric;
    metric.comparator = metricParams[1] as CompressionMetricComparator;
    metric.value = parseFloat(metricParams[2]) as number;
    if(Number.isNaN(parseFloat(metricParams[2]))) {
        throw new Error(`Snapshot metric compared value is not a number: ${metricParams[2]}`);
    }

    if(!log.compression.path) {
        throw new Error(`Snapshot path not defined.`);
    }

    if(!log.compression.name) {
        throw new Error(`Snapshot name not defined.`);
    }    

    let interval = setInterval(() => {
        // TODO: make it actually take the snapshots
        let stat = statSync(log.path);
        let size = stat.size;
        const now = Date.now();
        let take_snapshot:boolean = false;

        let cmp:comparator|undefined = undefined;
        try {
            cmp = get_comparator(metric.comparator) as comparator;
        } catch (e) {
            throw new Error(e as any);
        }

        // determine to take snapshot based on metric
        switch(metric.metric) {
            // time
            case CompressionMetric.age_min: {
                take_snapshot = cmp(time_diff_minutes(now, stat.birthtimeMs), metric.value);
            } break;
            case CompressionMetric.age_hrs: {
                take_snapshot = cmp(time_diff_hours(now, stat.birthtimeMs), metric.value);
            } break;
            case CompressionMetric.age_day: {
                take_snapshot = cmp(time_diff_days(now, stat.birthtimeMs), metric.value);
            } break;
            case CompressionMetric.age_mon: {
                take_snapshot = cmp(time_diff_months(now, stat.birthtimeMs), metric.value);
            } break;
            case CompressionMetric.age_yrs: {
                take_snapshot = cmp(time_diff_years(now, stat.birthtimeMs), metric.value);
            } break;

            // size
            case CompressionMetric.size_kb: {
                take_snapshot = cmp(size/Math.pow(1024,1), metric.value);
            } break;
            case CompressionMetric.size_mb: {
                take_snapshot = cmp(size/Math.pow(1024,2), metric.value);
            } break;
            case CompressionMetric.size_gb: {
                take_snapshot = cmp(size/Math.pow(1024,3), metric.value);
            } break;

            // line number
            case CompressionMetric.num_ent: {
                try {
                    let lines = parseInt(execSync(`sed -n '$=' "${log.path}"`).toString());
                    take_snapshot = cmp(lines, metric.value);
                } catch (e) {
                    throw new Error(`Could not get wordcount. ${e}`);
                }
            } break;
        };

        if(take_snapshot) {
            // TODO: Build snapshot functionality
            let date = GetFullDate();
            let yyyymmdd = `${date.year}-${date.month}-${date.day}`;
            let hhmmss = `${date.hours}-${date.minutes}-${date.seconds}`;

            // sub in variables for log file name - $date $time
            let snap_name = log.compression.name
                .replace(/\$date/g, yyyymmdd)
                .replace(/\$time/g, hhmmss);

            // sub in variables for log command - $logfile $outputfile
            let command = log.compression.command
                .replace(/\$logfile/g, log.path)
                .replace(/\$outputfile/g, join(log.compression.path, snap_name));

            // create snapshot directory if it doesn't exist
            if(!existsSync(log.compression.path)) {
                mkdirSync(log.compression.path);
            }

            try {
                execSync(command);
                // clear log file after compression (use unlink + write to reset creation time of file)
                unlinkSync(log.path);
                writeFileSync(log.path, "");
            } catch (e) {
                Log(`E`, false, `Log compression failed. command '${command}' returned => ${e}`);
            }
        }

    }, parseInt(log.compression.check_interval_S) * 1000);
}

interface comparator {(v1:number, v2:number): boolean};
function get_comparator(cmp:CompressionMetricComparator): comparator {
    switch (cmp) {
        case CompressionMetricComparator.gt: {
            return (v1,v2) => {return v1 > v2};
        } break;

        case CompressionMetricComparator.gte: {
            return (v1,v2) => {return v1 >= v2};
        }

        default: {
            throw new Error(`Unknown comparator "${cmp}`);
        }
    }
}