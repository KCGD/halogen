import { statSync } from "fs";
import { CompressionMetric, CompressionMetricComparator, CompressionMetricParams, LogParameters } from "../config2/halogenConfig";
import { time_diff_days } from "./time";

export function InitCompressionSnapshot(log:LogParameters): void {
    if(!log.compression) {
        // no logging compression set.
        return;
    }

    let metric:CompressionMetricParams = {} as CompressionMetricParams;
    // validation stuff
    {
        if(!log.compression.check_interval) {
            throw new Error(`Snapshot interval not defined.`);
        }
        if(!Number.isInteger(parseInt(log.compression.check_interval))) {
            throw new Error(`Invalid value for snapshot interval: ${log.compression.check_interval}`);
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
    }

    let interval = setInterval(() => {
        // TODO: make it actually take the snapshots
        let stat = statSync(log.path);
        const now = Date.now();
        let take_snapshot = false;

        let cmp:comparator|undefined = undefined;
        try {
            cmp = get_comparator(metric.comparator) as comparator;
        } catch (e) {
            throw new Error(e as any);
        }

        switch(metric.metric) {
            case CompressionMetric.age_day: {
                take_snapshot = cmp(time_diff_days(now, stat.birthtimeMs), metric.value);
            } break;
        };

    }, parseInt(log.compression.check_interval));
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