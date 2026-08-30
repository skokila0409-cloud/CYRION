"""
SQLAlchemy ORM models — all 14 tables
"""
import uuid
from datetime import datetime
from sqlalchemy import (
    String, Integer, Float, Boolean, DateTime, Text, ForeignKey, Enum
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


def uuid_str():
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"
    user_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    username: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    role: Mapped[str] = mapped_column(Enum("Analyst", "Administrator", "Viewer"), default="Analyst")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    sessions = relationship("Session", back_populates="user", cascade="all, delete")
    feedbacks = relationship("AnalystFeedback", back_populates="user")
    audit_logs = relationship("AuditLog", back_populates="user")


class Session(Base):
    __tablename__ = "sessions"
    session_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.user_id"), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="sessions")


class Dataset(Base):
    __tablename__ = "datasets"
    dataset_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    filename: Mapped[str] = mapped_column(String(256), nullable=False)
    source_type: Mapped[str] = mapped_column(Enum("csv", "pcap"), nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    row_count: Mapped[int] = mapped_column(Integer, default=0)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    flow_records = relationship("FlowRecord", back_populates="dataset", cascade="all, delete")
    packet_features = relationship("PacketFeature", back_populates="dataset", cascade="all, delete")
    state_windows = relationship("StateWindow", back_populates="dataset", cascade="all, delete")


class FlowRecord(Base):
    __tablename__ = "flow_records"
    flow_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    dataset_id: Mapped[str] = mapped_column(ForeignKey("datasets.dataset_id"), nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    src_ip: Mapped[str] = mapped_column(String(45))
    dst_ip: Mapped[str] = mapped_column(String(45))
    src_port: Mapped[int] = mapped_column(Integer)
    dst_port: Mapped[int] = mapped_column(Integer)
    protocol: Mapped[str] = mapped_column(String(16))
    tcp_flags: Mapped[str] = mapped_column(String(32))
    bytes_total: Mapped[float] = mapped_column(Float)
    packets_total: Mapped[float] = mapped_column(Float)
    duration: Mapped[float] = mapped_column(Float)
    iat_mean: Mapped[float] = mapped_column(Float)
    iat_std: Mapped[float] = mapped_column(Float)
    iat_max: Mapped[float] = mapped_column(Float)
    fwd_bytes: Mapped[float] = mapped_column(Float)
    bwd_bytes: Mapped[float] = mapped_column(Float)

    dataset = relationship("Dataset", back_populates="flow_records")


class PacketFeature(Base):
    __tablename__ = "packet_features"
    packet_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    dataset_id: Mapped[str] = mapped_column(ForeignKey("datasets.dataset_id"), nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    ttl: Mapped[float] = mapped_column(Float)
    ttl_variance: Mapped[float] = mapped_column(Float)
    window_size: Mapped[float] = mapped_column(Float)
    fragment_flags: Mapped[int] = mapped_column(Integer)
    payload_size_mean: Mapped[float] = mapped_column(Float)
    retransmissions: Mapped[int] = mapped_column(Integer)
    port_scan_score: Mapped[float] = mapped_column(Float)

    dataset = relationship("Dataset", back_populates="packet_features")


class StateWindow(Base):
    __tablename__ = "state_windows"
    state_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    dataset_id: Mapped[str] = mapped_column(ForeignKey("datasets.dataset_id"), nullable=False)
    window_start: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    window_end: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    vector_json: Mapped[str] = mapped_column(Text)  # JSON-serialized state vector
    label: Mapped[str] = mapped_column(String(64), default="benign")
    window_index: Mapped[int] = mapped_column(Integer, default=0)

    dataset = relationship("Dataset", back_populates="state_windows")
    transitions_from = relationship("StateTransition", foreign_keys="StateTransition.state_id", back_populates="state")


class StateTransition(Base):
    __tablename__ = "state_transitions"
    transition_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    state_id: Mapped[str] = mapped_column(ForeignKey("state_windows.state_id"), nullable=False)
    next_state_id: Mapped[str] = mapped_column(String(36))
    label: Mapped[str] = mapped_column(String(64))
    stage: Mapped[str] = mapped_column(String(64))

    state = relationship("StateWindow", foreign_keys=[state_id], back_populates="transitions_from")


class MLModel(Base):
    __tablename__ = "models"
    model_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    version: Mapped[str] = mapped_column(String(32), nullable=False)
    architecture: Mapped[str] = mapped_column(String(64))  # lstm / logistic_regression
    config_hash: Mapped[str] = mapped_column(String(64))
    lr_precision: Mapped[float] = mapped_column(Float, nullable=True)
    lr_recall: Mapped[float] = mapped_column(Float, nullable=True)
    lr_f1: Mapped[float] = mapped_column(Float, nullable=True)
    lr_fpr: Mapped[float] = mapped_column(Float, nullable=True)
    lstm_precision: Mapped[float] = mapped_column(Float, nullable=True)
    lstm_recall: Mapped[float] = mapped_column(Float, nullable=True)
    lstm_f1: Mapped[float] = mapped_column(Float, nullable=True)
    trained_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    dataset_hash: Mapped[str] = mapped_column(String(64))

    forecasts = relationship("Forecast", back_populates="model")


class Forecast(Base):
    __tablename__ = "forecasts"
    forecast_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    state_id: Mapped[str] = mapped_column(ForeignKey("state_windows.state_id"), nullable=False)
    model_id: Mapped[str] = mapped_column(ForeignKey("models.model_id"), nullable=False)
    probability: Mapped[float] = mapped_column(Float)
    confidence: Mapped[float] = mapped_column(Float)
    k_steps: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    model = relationship("MLModel", back_populates="forecasts")
    steps = relationship("ForecastStep", back_populates="forecast", cascade="all, delete")
    mitre_mappings = relationship("MitreMapping", back_populates="forecast", cascade="all, delete")
    explanations = relationship("Explanation", back_populates="forecast", cascade="all, delete")
    feedbacks = relationship("AnalystFeedback", back_populates="forecast")


class ForecastStep(Base):
    __tablename__ = "forecast_steps"
    step_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    forecast_id: Mapped[str] = mapped_column(ForeignKey("forecasts.forecast_id"), nullable=False)
    k: Mapped[int] = mapped_column(Integer)
    future_time_offset_s: Mapped[float] = mapped_column(Float)
    state_ref: Mapped[str] = mapped_column(Text)  # JSON vector
    probability: Mapped[float] = mapped_column(Float)
    stage: Mapped[str] = mapped_column(String(64))
    confidence: Mapped[float] = mapped_column(Float)

    forecast = relationship("Forecast", back_populates="steps")


class MitreMapping(Base):
    __tablename__ = "mitre_mappings"
    mapping_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    forecast_id: Mapped[str] = mapped_column(ForeignKey("forecasts.forecast_id"), nullable=False)
    technique_id: Mapped[str] = mapped_column(String(32))
    tactic: Mapped[str] = mapped_column(String(64))
    evidence: Mapped[str] = mapped_column(Text)

    forecast = relationship("Forecast", back_populates="mitre_mappings")


class Explanation(Base):
    __tablename__ = "explanations"
    explanation_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    forecast_id: Mapped[str] = mapped_column(ForeignKey("forecasts.forecast_id"), nullable=False)
    method: Mapped[str] = mapped_column(String(32))  # shap / attention
    feature: Mapped[str] = mapped_column(String(64))
    contribution: Mapped[float] = mapped_column(Float)
    direction: Mapped[str] = mapped_column(String(8))  # positive / negative

    forecast = relationship("Forecast", back_populates="explanations")


class AnalystFeedback(Base):
    __tablename__ = "analyst_feedback"
    feedback_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    forecast_id: Mapped[str] = mapped_column(ForeignKey("forecasts.forecast_id"), nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.user_id"), nullable=False)
    outcome: Mapped[str] = mapped_column(Enum("true_positive", "false_positive", "unknown"), default="unknown")
    notes: Mapped[str] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    forecast = relationship("Forecast", back_populates="feedbacks")
    user = relationship("User", back_populates="feedbacks")


class AuditLog(Base):
    __tablename__ = "audit_logs"
    audit_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.user_id"), nullable=True)
    action: Mapped[str] = mapped_column(String(128), nullable=False)
    object_id: Mapped[str] = mapped_column(String(36), nullable=True)
    object_type: Mapped[str] = mapped_column(String(64), nullable=True)
    detail: Mapped[str] = mapped_column(Text, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="audit_logs")
