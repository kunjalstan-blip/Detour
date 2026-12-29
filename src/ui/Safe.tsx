import { Component, type ReactNode } from 'react';
/** If one part trips over, the rest of the app carries on. `quiet` parts simply step aside. */
export class Safe extends Component<{ children: ReactNode; quiet?: boolean; at?: string }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidUpdate(p: { at?: string }) { if (this.state.bad && p.at !== this.props.at) this.setState({ bad: false }); }
  render() { if (!this.state.bad) return this.props.children; if (this.props.quiet) return null; return <main className="page"><header className="head"><h1>That tripped over</h1></header><p className="lead">Nothing’s lost: your photos, notes and bookings are still on this phone.</p><div className="acts"><button className="pill solid" onClick={() => location.reload()}>Open Detour again</button><a className="pill" href="#/booked">Go to Booked</a></div></main>; }
}
