export function time_diff_seconds(t1:number, t2:number): number {
    return Math.abs(t1-t2)/1000;
}

export function time_diff_minutes(t1: number, t2:number): number {
    return time_diff_seconds(t1, t2)/60;
}

export function time_diff_hours(t1: number, t2:number): number {
    return time_diff_minutes(t1, t2)/60;
}

export function time_diff_days(t1: number, t2:number): number {
    return time_diff_hours(t1, t2)/24;
}

export function time_diff_months(t1: number, t2:number): number {
    return time_diff_days(t1, t2)/28;
}

export function time_diff_years(t1: number, t2:number): number {
    return time_diff_months(t1, t2)/12;
}