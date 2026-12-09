/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as automation from "../automation.js";
import type * as automationIds from "../automationIds.js";
import type * as http from "../http.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_env from "../lib/env.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_functions from "../lib/functions.js";
import type * as lib_outbox from "../lib/outbox.js";
import type * as lib_signature from "../lib/signature.js";
import type * as lib_text from "../lib/text.js";
import type * as lib_views from "../lib/views.js";
import type * as loans from "../loans.js";
import type * as model_dates from "../model/dates.js";
import type * as model_domain from "../model/domain.js";
import type * as model_loanRules from "../model/loanRules.js";
import type * as seed from "../seed.js";
import type * as tools from "../tools.js";
import type * as users from "../users.js";
import type * as validators from "../validators.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  automation: typeof automation;
  automationIds: typeof automationIds;
  http: typeof http;
  "lib/access": typeof lib_access;
  "lib/env": typeof lib_env;
  "lib/errors": typeof lib_errors;
  "lib/functions": typeof lib_functions;
  "lib/outbox": typeof lib_outbox;
  "lib/signature": typeof lib_signature;
  "lib/text": typeof lib_text;
  "lib/views": typeof lib_views;
  loans: typeof loans;
  "model/dates": typeof model_dates;
  "model/domain": typeof model_domain;
  "model/loanRules": typeof model_loanRules;
  seed: typeof seed;
  tools: typeof tools;
  users: typeof users;
  validators: typeof validators;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
