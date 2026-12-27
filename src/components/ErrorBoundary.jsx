import { Component } from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    // Log full details to developer console for debugging
    console.error('[NearNest AI ErrorBoundary]', error, errorInfo)
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && this.props.resetKey !== prevProps.resetKey) {
      this.setState({ hasError: false, error: null })
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null })
    if (this.props.onReset) this.props.onReset()
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    const { title, message, compact = false } = this.props

    return (
      <div
        role="alert"
        className={`surface-card flex flex-col items-center justify-center rounded-3xl text-center ${
          compact ? 'px-5 py-10' : 'mx-auto my-24 max-w-xl px-6 py-14'
        }`}
      >
        <div className="flex h-13 w-13 items-center justify-center rounded-full border border-[#C69B60]/45 bg-[#FAF1E2] text-[#9E6E2E]">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="mt-4 font-display text-2xl font-bold text-[#10251F]">
          {title || 'Something went wrong'}
        </h2>
        <p className="mt-2 max-w-md text-sm text-[#58655E]">
          {message ||
            'We hit an unexpected issue while rendering this section. You can retry without losing your saved places.'}
        </p>
        {this.state.error?.message && (
          <details className="mt-4 w-full max-w-md rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-3 py-2 text-left text-xs text-[#55615B]">
            <summary className="cursor-pointer font-medium text-[#10251F]">
              Technical details
            </summary>
            <p className="mt-1.5 break-words font-mono text-[11px] text-[#7A342B]">
              {this.state.error.message}
            </p>
          </details>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={this.handleReset}
            className="btn-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#C69B60]" />
            Try Again
          </button>
          {!compact && (
            <a
              href="#/"
              onClick={this.handleReset}
              className="btn-secondary-cream inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
            >
              <Home className="h-3.5 w-3.5" />
              Return Home
            </a>
          )}
        </div>
      </div>
    )
  }
}
