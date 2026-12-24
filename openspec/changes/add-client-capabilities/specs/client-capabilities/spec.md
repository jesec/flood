# Spec Delta

## Purpose

Flood adapts its API and interface to what the connected torrent client actually supports, so users are never offered actions or settings their client cannot honor.

## ADDED Requirements

### Requirement: Client capabilities are exposed over the API

The authenticated client API SHALL expose the connected client's capabilities, including supported torrent actions, add and move options, torrent priority semantics, and the client settings fields the adapter supports.

#### Scenario: Authenticated capabilities request

- **WHEN** an authenticated user requests the capabilities of their connected client
- **THEN** the response reports `tags`, `initialSeeding`, `sequential`, `torrentPriority`, `filePriority`, `add`, `move`, `trackers`, and `clientSettings` for that client

#### Scenario: Unauthenticated capabilities request

- **WHEN** an unauthenticated request asks for client capabilities
- **THEN** the request is rejected by the existing authentication middleware

### Requirement: Capabilities are scoped to the requesting user's connection

The capabilities API SHALL report the capabilities of the client instance configured for the authenticated user, including any runtime detection performed against that instance.

#### Scenario: Different users, different clients

- **WHEN** two users are connected to different clients or different client versions
- **THEN** each user's capabilities request reports that user's own client and instance-specific support

### Requirement: Capabilities reflect client version where support differs

An adapter SHALL refine its capabilities from per-instance version or method information when a feature's availability depends on the client version, and SHALL expose only the resolved support, not the version.

#### Scenario: Transmission without label support

- **WHEN** the connected Transmission instance reports an RPC version older than the one that introduced labels
- **THEN** capabilities report tags as unsupported and the tag UI is hidden

#### Scenario: Transmission with label support

- **WHEN** the connected Transmission instance reports an RPC version that includes labels
- **THEN** capabilities report tags as supported

### Requirement: Capabilities are cached per connection instance

An adapter's capability descriptor SHALL be cached for the lifetime of the client connection, and SHALL be recomputed after the connection is re-established, so repeated requests and activity stream snapshots do not probe the client every time.

#### Scenario: Repeated snapshots reuse the cached descriptor

- **WHEN** the activity stream reconnects more than once while the client connection stays healthy
- **THEN** the server reads the cached descriptor instead of probing the client again

#### Scenario: Reconnected client recomputes capabilities

- **WHEN** a failed client connection starts succeeding again
- **THEN** the cached descriptor is discarded and the next snapshot reflects the reconnected client

### Requirement: Capabilities are delivered with the activity stream initialization

Flood SHALL deliver capabilities in the activity stream's initial snapshot, before the torrent list, and the authenticated interface SHALL wait for that dependency before it becomes interactive, alongside the transfer history, torrent list, and taxonomy dependencies.

#### Scenario: Capabilities available before the torrent interface

- **WHEN** the user opens the authenticated interface
- **THEN** the activity stream emits capabilities before the torrent list snapshot, and the torrent interface is shown only after the `client-capabilities` dependency is satisfied

#### Scenario: Capabilities unavailable

- **WHEN** an adapter cannot report capabilities for the connected client
- **THEN** the stream still satisfies the dependency and capability-gated controls remain hidden

#### Scenario: Reconnecting refreshes capabilities

- **WHEN** the activity stream reconnects after the client connection was re-established
- **THEN** the new snapshot carries the recomputed descriptor and the interface reflects any changed support

### Requirement: Unsupported torrent actions are not offered

The torrent interface SHALL NOT present an action whose capability is unsupported by the connected client.

#### Scenario: Transmission initial seeding and sequential download

- **WHEN** the connected client is Transmission
- **THEN** the torrent context menu contains neither "Set initial seeding" nor "Set sequential download"

#### Scenario: Deluge tags

- **WHEN** the connected client is Deluge
- **THEN** the torrent context menu contains no tag action

#### Scenario: Neptune torrent priority

- **WHEN** the connected client is Neptune
- **THEN** the torrent context menu contains no torrent priority control

### Requirement: Torrent priority control matches the client's priority model

The interface SHALL render the torrent priority control that matches the connected client's semantics: a four-level priority meter for level-based clients, queue top/bottom actions for queue-based clients, low/normal/high bandwidth priority for bandwidth-based clients, and no control when the client has no torrent priority.

#### Scenario: Level-based client

- **WHEN** the connected client has level-based torrent priority, such as rTorrent
- **THEN** the context menu shows the four-level priority meter and selecting a level submits that level

#### Scenario: Queue-based client

- **WHEN** the connected client maps priority onto queue position, such as qBittorrent
- **THEN** the context menu shows queue top/bottom actions instead of the four-level meter

#### Scenario: Bandwidth-based client

- **WHEN** the connected client maps priority onto bandwidth priority, such as Transmission
- **THEN** the context menu offers low, normal, and high bandwidth priority

#### Scenario: Client without torrent priority

- **WHEN** the connected client has no torrent priority, such as Deluge or Neptune
- **THEN** no torrent priority control is shown

### Requirement: Per-file priority control reflects client support

The torrent files interface SHALL offer per-file priority controls only when the connected client can represent file priority levels, and SHALL hide the priority column and the set-priority action otherwise.

#### Scenario: Client without file priority

- **WHEN** the connected client cannot represent file priority levels, such as Neptune
- **THEN** the files tab shows no per-file priority meter and no set-priority control

#### Scenario: Client with file priority

- **WHEN** the connected client supports file priority levels, such as Deluge, qBittorrent, rTorrent, or Transmission
- **THEN** the files tab shows the per-file priority meter and the set-priority control

### Requirement: Add-torrent options reflect client support

The add-torrent interface SHALL only offer inputs the connected client supports: URL and magnet entry when the client can add them, the sequential toggle when sequential download is supported, and the base-path toggle when the client supports adding by base path.

#### Scenario: File-only client

- **WHEN** the connected client can only add torrents from files, such as Neptune
- **THEN** the add-torrent modal offers file upload only and does not advertise magnet handling

#### Scenario: Magnet support

- **WHEN** the connected client cannot add magnet URIs, such as rTorrent
- **THEN** Flood does not register itself as a magnet protocol handler and magnet input is not offered as supported

#### Scenario: Client without sequential download

- **WHEN** the connected client does not support sequential download, such as Transmission
- **THEN** the add-torrent modal does not show the sequential toggle

### Requirement: Move options reflect client support

The move interface SHALL only present options the connected client honors, and SHALL NOT present a move-data option for clients that always move data.

#### Scenario: Client that always moves data

- **WHEN** the connected client always moves data on location change, such as Deluge or qBittorrent
- **THEN** the move dialog shows the destination without move-data, check-hash, or base-path options

#### Scenario: Client with move options

- **WHEN** the connected client is rTorrent
- **THEN** the move dialog shows destination, base path, move data, and check hash

#### Scenario: Client with partial move options

- **WHEN** the connected client is Transmission
- **THEN** the move dialog shows destination and move data, and omits check hash and base path

### Requirement: Client settings form shows only supported fields

The client settings form SHALL render only the fields the connected client declares supported, and SHALL NOT display placeholder values for unsupported fields.

#### Scenario: Client with a subset of settings

- **WHEN** the connected client exposes only a subset of the client settings fields, such as Deluge or qBittorrent
- **THEN** the settings tabs show only those fields, without `-1` or `0` placeholders for the rest

### Requirement: Unsupported operations fail explicitly

The API SHALL reject a torrent operation the connected client does not support instead of returning success without performing it.

#### Scenario: Deluge tags and priority

- **WHEN** a request sets tags or torrent priority on Deluge
- **THEN** the request fails with an error response and the torrent is unchanged

#### Scenario: Neptune priority

- **WHEN** a request sets torrent priority on Neptune
- **THEN** the request fails with an error response

### Requirement: rTorrent sequential capability follows runtime detection

rTorrent's sequential capability SHALL reflect whether the connected instance exposes the sequential-download method, and sequential controls SHALL be hidden when it does not.

#### Scenario: rTorrent without sequential support

- **WHEN** the connected rTorrent instance does not expose `d.down.sequential.set`
- **THEN** capabilities report sequential download as unsupported and no sequential controls are shown
