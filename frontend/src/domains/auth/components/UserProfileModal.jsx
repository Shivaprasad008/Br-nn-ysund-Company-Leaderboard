import React from "react";
import { X, User, Mail, Building, Briefcase, Calendar, LogOut, ShieldCheck } from "lucide-react";

export default function UserProfileModal({ isOpen, user, onClose, onLogout }) {
  if (!isOpen || !user) return null;

  const initials = user.full_name
    ? user.full_name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
    : "ID";

  const memberSince = user.created_at
    ? new Date(user.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
    : "Active Member";

  return (
    <div className="auth-modal-overlay" onClick={onClose}>
      <div
        className="auth-modal-card profile-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="auth-modal-header">
          <div className="auth-brand-badge">
            <ShieldCheck size={16} className="text-accent-blue" />
            <span>User Profile</span>
          </div>
          <button className="auth-modal-close" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <div className="profile-hero">
          <div className="profile-avatar">{initials}</div>
          <div className="profile-name">{user.full_name}</div>
          <div className="profile-email">{user.email}</div>
          <div className="profile-badge">{user.role || "Enterprise Analyst"}</div>
        </div>

        <div className="profile-details-list">
          <div className="profile-detail-item">
            <Building size={15} color="var(--text-muted)" />
            <span className="profile-detail-label">Organization:</span>
            <span className="profile-detail-val">{user.company || "Independent Research"}</span>
          </div>

          <div className="profile-detail-item">
            <Briefcase size={15} color="var(--text-muted)" />
            <span className="profile-detail-label">Designation:</span>
            <span className="profile-detail-val">{user.role || "Analyst"}</span>
          </div>

          <div className="profile-detail-item">
            <Calendar size={15} color="var(--text-muted)" />
            <span className="profile-detail-label">Member Since:</span>
            <span className="profile-detail-val">{memberSince}</span>
          </div>
        </div>

        <div className="profile-actions">
          <button
            type="button"
            className="btn btn-secondary profile-logout-btn"
            onClick={() => {
              onLogout();
              onClose();
            }}
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
