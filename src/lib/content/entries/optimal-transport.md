---
title: Dynamic multi-agent assignment via discrete optimal transport
kind: research
object: swarm
period: 2022
order: 4
summary: Assigning a swarm to a moving swarm once, using costs that follow the dynamics rather than distance.
links:
  - label: IEEE TCNS
    href: https://ieeexplore.ieee.org/document/9672686
  - label: arXiv
    href: https://arxiv.org/abs/1910.10748
  - label: rust-optimal-transport
    href: https://github.com/kachark/rust-optimal-transport
  - label: mads
    href: https://github.com/kachark/mads
  - label: formflight-rs
    href: https://github.com/kachark/formflight-rs
---

<script>
  import ManeuverSandbox from '$lib/components/maneuver/ManeuverSandbox.svelte';
</script>

How should a swarm of vehicles split up a changing task — say, rendezvousing with another moving swarm? Matching each agent to its nearest target looks reasonable, but distance ignores how the vehicles actually move.

This work reframes the dynamic assignment problem as discrete optimal transport, turning a combinatorial search into a tractable linear program. The cost of each pairing comes from the dynamics themselves, so the assignment accounts for a heterogeneous fleet's capabilities, and it only has to be computed once over the operating lifetime. As the swarm grows the benefit grows too: close to 50% lower cost than distance-based assignment in simulation, including linearized orbital relative motion (Clohessy–Wiltshire).

Try it: draw where the fleet should end up, and the solver works out who goes where.

<ManeuverSandbox />

Published in _IEEE Transactions on Control of Network Systems_, January 2022.
