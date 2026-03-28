# System Architecture (Hexagonal)

## 🎯 Vision

A **distributed browser orchestration platform** using:

* Hexagonal Architecture
* Event-driven communication (Kafka later)
* High-throughput execution

---

## 🧠 Core Rule

> Dependencies point INWARD

---

## 🏗️ Structure

```txt
          External World
   (HTTP, Kafka, CLI, etc.)
                ↓
        Inbound Adapters
                ↓
           Application
                ↓
              Domain
                ↓
             Ports
                ↓
        Outbound Adapters
   (Chrome, FS, Queue, DB)
```

---

## 🧩 Layers

### Domain

* Entities
* Interfaces (ports)
* Pure logic

---

### Application

* Use cases
* Orchestration logic

---

### Adapters

#### Inbound

* HTTP (NestJS controllers)
* Kafka consumers (future)

#### Outbound

* Chrome launcher
* File system
* Queue
* Database

---

## 🚀 Scaling

* Add Kafka as inbound adapter
* Add BullMQ as outbound adapter
* Add Puppeteer as outbound adapter

---

## 💡 Key Benefit

> You can replace ANY external system without breaking your core
