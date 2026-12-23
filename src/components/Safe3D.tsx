import * as React from "react";

// Some browsers can't show 3D (no WebGL). Without this, a crown that fails
// to draw takes the whole site down to a blank page. With it, only the crown
// is missing.
export class Safe3D extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
