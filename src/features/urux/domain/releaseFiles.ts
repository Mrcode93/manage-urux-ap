/**
 * Works out what each picked build file is from its name, so a release is
 * uploaded by picking everything the build produced at once. Pure — tested
 * under node:test.
 */

export type ReleaseTarget = 'windows-x86_64' | 'darwin-universal' | 'darwin-aarch64' | 'darwin-x86_64';
export type ReleaseFileKind = 'installer' | 'updater';

export interface PickedBuild {
  name: string;
}

export interface PlannedFile<T extends PickedBuild> {
  file: T;
  /** The file's name without a copy number the phone added ("UrCash.app 2.tar.gz"). */
  fileName: string;
  target: ReleaseTarget;
  kind: ReleaseFileKind;
  /** The `.sig` picked along with it; without one the file is download-only. */
  signature?: T;
}

export interface UploadPlan<T extends PickedBuild> {
  files: PlannedFile<T>[];
  /** Names that can't be uploaded, and why. */
  problems: { name: string; reason: 'unknown' | 'unsigned' | 'duplicate' }[];
}

/** Same rule as the server: three plain numbers. */
export function isReleaseVersion(v: string): boolean {
  return /^(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){2}$/.test(v);
}

/**
 * iOS Files and macOS add " 2" / " (2)" to a file whose name is already taken: at the end
 * ("x.dmg 2") or before the extensions ("UrCash.app 2.tar.gz"). Drop it, so the build is still
 * recognised and keeps its real name.
 */
export function cleanBuildName(name: string): string {
  return name
    .trim()
    .replace(/\s+\(?\d+\)?$/, '')
    .replace(/\s+\(?\d+\)?(?=(\.(app|tar|gz|dmg|exe|msi|sig))+$)/i, '');
}

function macArch(name: string): ReleaseTarget | undefined {
  if (/universal/.test(name)) return 'darwin-universal';
  if (/aarch64|arm64/.test(name)) return 'darwin-aarch64';
  if (/x86_64|x64/.test(name)) return 'darwin-x86_64';
  return undefined;
}

export function planUpload<T extends PickedBuild>(picked: readonly T[]): UploadPlan<T> {
  const plan: UploadPlan<T> = { files: [], problems: [] };
  const lower = (f: T) => cleanBuildName(f.name).toLowerCase();
  const sigs = picked.filter((f) => lower(f).endsWith('.sig'));
  const builds = picked.filter((f) => !lower(f).endsWith('.sig'));
  // Tauri names the Mac update plain "UrCash.app.tar.gz": it belongs to the disk image picked with it.
  const dmgArch = [...new Set(builds.filter((f) => lower(f).endsWith('.dmg')).map((f) => macArch(lower(f)) ?? 'darwin-universal'))];

  for (const file of builds) {
    const name = lower(file);
    const signature = sigs.find((s) => lower(s) === `${name}.sig`);
    let target: ReleaseTarget | undefined;
    let kind: ReleaseFileKind = 'installer';
    if (/\.(exe|msi)$/.test(name)) target = 'windows-x86_64';
    else if (name.endsWith('.dmg')) target = macArch(name) ?? 'darwin-universal';
    else if (name.endsWith('.app.tar.gz')) {
      kind = 'updater';
      target = macArch(name) ?? (dmgArch.length > 1 ? undefined : (dmgArch[0] ?? 'darwin-universal'));
    }

    if (!target) plan.problems.push({ name: file.name, reason: 'unknown' });
    else if (kind === 'updater' && !signature) plan.problems.push({ name: file.name, reason: 'unsigned' });
    else if (plan.files.some((f) => f.target === target && f.kind === kind)) plan.problems.push({ name: file.name, reason: 'duplicate' });
    else plan.files.push({ file, fileName: cleanBuildName(file.name), target, kind, signature });
  }
  const used = new Set(plan.files.map((f) => f.signature));
  for (const s of sigs) {
    if (!used.has(s) && !builds.some((b) => `${lower(b)}.sig` === lower(s))) plan.problems.push({ name: s.name, reason: 'unknown' });
  }
  return plan;
}
