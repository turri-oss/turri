// A test session writes no ledger and does not check for updates on npm.
process.env.TURRI_LEDGER ??= "off";
process.env.TURRI_UPDATE_CHECK ??= "off";
// Nor does it read the person's global config, ~/.turri/config.turri.yaml: a folder of the test run's own, empty, is the
// global config's - a test that wants one writes it there.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";
const turriHome = mkdtempSync(join(tmpdir(), "turri-home-"));
process.env.TURRI_HOME = turriHome;
delete process.env.TURRI_COMMAND_TIMEOUT;
afterAll(() => rmSync(turriHome, { recursive: true, force: true }));
