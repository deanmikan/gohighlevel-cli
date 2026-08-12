import { CliError } from "./errors.js"
import type { Environment } from "./types.js"

export function requiredEnvironmentValue(environment: Environment, name: string): string {
  const value = environment[name]?.trim()
  if (!value) {
    throw new CliError("missing_credentials", `${name} is not set`, 1)
  }
  return value
}

export interface Connection {
  privateIntegrationToken: string
  locationId: string
}

/**
 * The only connection inputs. The location is fixed by the configured
 * extension; callers can never supply or override it.
 */
export function readConnection(environment: Environment): Connection {
  return {
    privateIntegrationToken: requiredEnvironmentValue(environment, "GHL_PRIVATE_INTEGRATION_TOKEN"),
    locationId: requiredEnvironmentValue(environment, "GHL_LOCATION_ID"),
  }
}