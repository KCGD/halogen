import { CompressionMetric, CompressionMetricComparator, CompressionMetricParams, CompressionParameters, Logging, LogParameters, Server } from "../config2/halogenConfig";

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
        metric.value = parseFloat(metricParams[2]);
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
    }, parseInt(log.compression.check_interval));
}