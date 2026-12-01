import type { Layer } from "../layers.ts"

export type PageData = {
  layers: Layer[]
  homeRowMods: Record<string, string>
  keyNames: Record<string, string>
  browserCodes: Record<string, string>
}
