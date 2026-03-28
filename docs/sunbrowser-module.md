# SunBrowser Module Specification (Hexagonal Architecture)

## 🎯 Goal

Implement a **SunBrowser module** using **Hexagonal Architecture (Ports & Adapters)**.

The system must:

* launch persistent Chrome instances
* manage profiles and proxies
* expose HTTP API
* remain decoupled from infrastructure

---

## 🧠 Core Principle

> Business logic must NOT depend on frameworks or external tools

---

## 🏗️ Architecture

```txt
Inbound Adapter (HTTP Controller)
        ↓
Application (Use Cases)
        ↓
Ports (Interfaces)
        ↓
Outbound Adapters (Chrome, FS, etc.)
```

---

## 📁 Structure

```txt
sun-browser/
 ├── application/
 │    └── usecases/
 │         └── open-browser.usecase.ts
 │
 ├── domain/
 │    ├── entities/
 │    │     └── browser-instance.entity.ts
 │    └── ports/
 │          ├── browser-launcher.port.ts
 │          ├── browser-repository.port.ts
 │          ├── profile.port.ts
 │          └── port-manager.port.ts
 │
 ├── infrastructure/
 │    ├── adapters/
 │    │     ├── chrome-launcher.adapter.ts
 │    │     ├── in-memory-browser.repository.ts
 │    │     ├── filesystem-profile.adapter.ts
 │    │     └── port-manager.adapter.ts
 │
 ├── presentation/
 │    ├── http/
 │    │     └── sun-browser.controller.ts
 │    └── dto/
 │          └── create-browser.dto.ts
 │
 ├── sun-browser.module.ts
```

---

## 🧩 Ports (IMPORTANT)

### BrowserLauncherPort

```ts
export interface BrowserLauncherPort {
  launch(params: {
    profilePath: string;
    port: number;
    proxy?: string;
  }): Promise<{ process: any }>;
}
```

---

### BrowserRepositoryPort

```ts
export interface BrowserRepositoryPort {
  save(instance: BrowserInstance): void;
  findByProfileId(profileId: string): BrowserInstance | null;
}
```

---

### ProfilePort

```ts
export interface ProfilePort {
  getProfilePath(profileId: string): Promise<string>;
}
```

---

### PortManagerPort

```ts
export interface PortManagerPort {
  getNextPort(): number;
}
```

---

## 🧠 Use Case

### OpenBrowserUseCase

Responsibilities:

1. Check if browser exists
2. Get profile path
3. Allocate port
4. Launch browser (via port)
5. Save instance
6. Return debug URL

---

## 🔁 Flow

```txt
Controller → UseCase → Ports → Adapters → Chrome Process
```

---

## ⚠️ Rules

* No NestJS imports inside domain
* No Puppeteer inside core
* No direct `spawn` outside adapter
* Use dependency inversion

---

## 📤 Response

```json
{
  "profileId": "profile-1",
  "debugUrl": "http://localhost:9222"
}
```

---

## 🚀 Extensibility

You can later plug:

* Puppeteer adapter
* Kafka adapter
* Redis queue adapter

WITHOUT changing core logic
