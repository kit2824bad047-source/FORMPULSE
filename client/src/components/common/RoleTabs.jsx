import React from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, Briefcase, Shield } from 'lucide-react';

const ALL_ROLES = [
  { id: 'student', label: 'Student', icon: GraduationCap },
  { id: 'faculty', label: 'Faculty', icon: Briefcase },
  { id: 'admin', label: 'Admin', icon: Shield },
];

const RoleTabs = ({ selectedRole, onChange, showAdmin = true, layoutIdPrefix = "roleTab" }) => {
  const roles = showAdmin ? ALL_ROLES : ALL_ROLES.filter(r => r.id !== 'admin');

  return (
    <div className="role-tabs">
      {roles.map((role) => {
        const Icon = role.icon;
        const isActive = selectedRole === role.id;
        return (
          <button
            key={role.id}
            type="button"
            className={`role-tab ${isActive ? 'active' : ''}`}
            onClick={() => onChange(role.id)}
          >
            {isActive && (
              <motion.div
                layoutId={layoutIdPrefix}
                className="role-tab-indicator"
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              />
            )}
            <span className="ic"><Icon size={14} /></span>
            <span className="label">{role.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default RoleTabs;
