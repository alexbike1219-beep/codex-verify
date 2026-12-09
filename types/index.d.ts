declare module 'claude-code' {
  interface PluginState {
    verify: {
      open: boolean
      model: string
      effort: string
      info: string | null
      launcher: string
      presets: string
      jobs: string
      tutorial: string
      selected: string
      showAll: boolean
      viewer: string
      page: number
    }
  }
}
