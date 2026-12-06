import type { ProjectId } from '@/features/projects/config';

/** The product's own app icon, so each project is recognised at a glance. */
export function ProjectMark({ project, size = 40 }: { project: ProjectId; size?: number }) {
  return (
    <img
      src={`/${project}.png`}
      alt=""
      width={size}
      height={size}
      className="shrink-0 bg-surface object-cover"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.24) }}
    />
  );
}
