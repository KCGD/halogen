import { z } from "zod";

/** primitives from your config system */
export const BoolStringSchema = z.union([z.literal("true"), z.literal("false")]);
export const NumStringSchema = z.string(); // you can tighten to /^\d+$/ if desired

/** ---- redirect_config ---- */
export const RedirectConfigSchema = z.object({
  uri: z.string(),
  code: NumStringSchema,
  exclude_hostnames: z.array(z.string()).optional(),
});

/** ---- rl_config ---- */
export const RateLimitConfigSchema = z.object({
  window: NumStringSchema,
  limit: NumStringSchema,
});

/** ---- ssl_config ---- */
export const SslConfigSchema = z.object({
  cert: z.string(),
  key: z.string(),
  ca: z.string(),
});

/** ---- securityOpts + TLS/SSL nested ---- */
export const SecTLSOptsSchema = z.object({
  "1.3": BoolStringSchema,
  "1.2": BoolStringSchema,
  "1.1": BoolStringSchema,
  "1.0": BoolStringSchema,
});

export const SecSSLOptsSchema = z.object({
  "3.0": BoolStringSchema,
  "2.0": BoolStringSchema,
});

export const SecurityOptsSchema = z.object({
  TLS: SecTLSOptsSchema.optional(),
  SSL: SecSSLOptsSchema.optional(),
  "Strict-Transport-Security": z.string().optional(),
  useCipherList: BoolStringSchema,
  ciphers: z.array(z.string()),
});

/** ---- Server ---- */
export const ServerSchema = z.object({
  enabled: BoolStringSchema,
  root: z.union([z.string(), z.literal("none")]),
  port: NumStringSchema,
  workerport: NumStringSchema,
  ssl: BoolStringSchema,
  allowHttp1: BoolStringSchema.optional(),
  acceptHosts: z.union([z.literal("all"), z.string()]),
  workers: NumStringSchema,

  redirect: RedirectConfigSchema.optional(),
  ratelimit: RateLimitConfigSchema.optional(),
  ssl_config: SslConfigSchema.optional(),
  security: SecurityOptsSchema.optional(),
});

/** ---- Halogencfg ---- */
export const HalogenCfgSchema = z.object({
  workerTargetUser: z.string(),
  defaultEditor: z.string(),
});

/** ---- Logging ---- */

/* enums */
export enum CompressionMetric {
  size_kb = "size_kb",
  size_mb = "size_mb",
  size_gb = "size_gb",
  age_min = "age_min",
  age_hrs = "age_hrs",
  age_day = "age_day",
  age_mon = "age_mon",
  age_yrs = "age_yrs",
  num_ent = "num_ent",
}
export enum CompressionMetricComparator {
  gt = "gt",
  gte = "gte",
}

export const CompressionMetricSchema = z.nativeEnum(CompressionMetric);
export const CompressionMetricComparatorSchema = z.nativeEnum(CompressionMetricComparator);

export const CompressionMetricParamsSchema = z.object({
  metric: CompressionMetricSchema,
  comparator: CompressionMetricComparatorSchema,
  value: z.union([NumStringSchema, z.number()]),
});

/**
 * CompressionParameters uses CompressionMetricString = string,
 * so `metric` is *not* restricted to the enum above.
 */
export const CompressionParametersSchema = z.object({
  path: z.string(),
  name: z.string(),
  command: z.string(),
  metric: z.string(),               // CompressionMetricString
  check_interval_S: NumStringSchema,
});

export const LogParametersSchema = z.object({
  format: z.union([z.string(), z.literal("any")]),
  path: z.string(),
  fileFormat: z.array(z.string()),
  compression: CompressionParametersSchema.optional(),
});

/** Logging is a map of log-name -> LogParameters */
export const LoggingSchema = z.record(z.string(), LogParametersSchema);

/** ---- Http ---- */
export const HttpSchema = z.object({
  signature: z.string().optional(),
});

/** ---- HalogenConfig (top-level) ---- */
export const HalogenConfigSchema = z
  .object({
    halogen: HalogenCfgSchema,
    servers: z.record(z.string(), ServerSchema),
    logging: LoggingSchema,
    http: HttpSchema,
  })
  .strict();

export type HalogenConfig = z.infer<typeof HalogenConfigSchema>;
