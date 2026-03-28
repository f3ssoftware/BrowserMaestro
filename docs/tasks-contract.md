## 🧠 Hexagonal Integration

Tasks are **input to the system** and must be handled via:

* inbound adapters (HTTP / Kafka)
* processed by use cases
* never directly coupled to infrastructure

---

## 🔁 Flow

```txt
Task → Inbound Adapter → Use Case → Domain → Ports → Adapters
```
