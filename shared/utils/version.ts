export interface AppVersionInfo {
  version: string
  commit: string
}

export function formatUpdateMessage(current: AppVersionInfo, latest: AppVersionInfo | null): string {
  if (!latest) {
    return 'haze wurde aktualisiert. Deine Liste und wartende Änderungen bleiben erhalten.'
  }
  if (latest.version === current.version) {
    return `Neue Version verfügbar: ${latest.version} (${latest.commit}) – du nutzt ${current.version} (${current.commit}).`
  }
  return `Neue Version verfügbar: ${latest.version} – du nutzt ${current.version}.`
}
