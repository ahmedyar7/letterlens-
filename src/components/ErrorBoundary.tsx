import { Component, type ReactNode } from "react";
import StateMessage from "@/components/StateMessage";
import { getUiLang, translate, type MsgKey } from "@/lib/i18n";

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
    // A class can't use hooks; the language rarely changes while this message is shown.
    const t = (key: MsgKey) => translate(getUiLang(), key);
    return (
      <StateMessage
        variant="error"
        title={t("eb.title")}
        body={t("eb.body")}
        primary={{ label: t("app.reload"), onClick: () => window.location.reload() }}
        secondary={{ label: t("common.home"), onClick: () => window.location.assign("/") }}
      />
    );
  }
}
