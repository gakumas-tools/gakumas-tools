// Imported first wherever the app's code starts (the page through
// instrumentation-client.js, the simulator's worker), so the built-ins are
// there before any other module runs.
import { installPolyfills } from "./polyfills";

installPolyfills();
