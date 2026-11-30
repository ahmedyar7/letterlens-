import { Component, type ReactNode } from "react";
import StateMessage from "@/components/StateMessage";

// Route-level error boundary (Day 4 Part A, finding 14): a render crash shows a message instead of a blank page.
// PRIVACY: never shows or logs the error (its message or stack can contain letter text). React already reports
// render errors in development; this component adds no console output.
// Also catches a failed lazy-chunk load after a new deploy (old page, new files): "Reload" fixes that.

interface Props {
  children: ReactNode;
}

interface State {
  crashed: boolean;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { crashed: false };

  static getDerivedStateFromError(): State {
    return { crashed: true };
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <StateMessage
        variant="error"
        title="Something went wrong on this page."
        body="Your letter wasn't sent anywhere. Reload the page, or go back to the start."
        primary={{ label: "Reload", onClick: () => window.location.reload() }}
        secondary={{ label: "Go to Home", onClick: () => window.location.assign("/") }}
      />
    );
  }
}
