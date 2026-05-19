const fs = require('fs');
const path = require('path');
const os = require('os');

const CONFIG_DIR = path.join(os.homedir(), '.claude', 'orgo-workstation');
const PROFILES_FILE = path.join(CONFIG_DIR, 'profiles.json');

/**
 * Manages local configuration and VPS profiles
 */
class ConfigStore {
  constructor() {
    this._ensureConfigDir();
    this._loadProfiles();
  }

  /**
   * Ensure config directory exists
   */
  _ensureConfigDir() {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
    }
  }

  /**
   * Load VPS profiles from disk
   */
  _loadProfiles() {
    if (fs.existsSync(PROFILES_FILE)) {
      try {
        const data = fs.readFileSync(PROFILES_FILE, 'utf8');
        this.profiles = JSON.parse(data).vps_profiles || [];
      } catch (error) {
        console.error('Error loading profiles:', error);
        this.profiles = [];
      }
    } else {
      this.profiles = [];
    }
  }

  /**
   * Save profiles to disk
   */
  _saveProfiles() {
    try {
      const data = JSON.stringify({ vps_profiles: this.profiles }, null, 2);
      fs.writeFileSync(PROFILES_FILE, data, { mode: 0o600 });
    } catch (error) {
      console.error('Error saving profiles:', error);
      throw new Error(`Failed to save VPS profiles: ${error.message}`);
    }
  }

  /**
   * Get all VPS profiles
   */
  getVpsProfiles() {
    return this.profiles;
  }

  /**
   * Get a specific VPS profile by ID
   */
  getVpsProfile(vps_id) {
    return this.profiles.find(p => p.id === vps_id);
  }

  /**
   * Add a new VPS profile
   */
  addVpsProfile(profile) {
    if (this.profiles.some(p => p.id === profile.id)) {
      throw new Error('VPS profile with this ID already exists');
    }
    this.profiles.push({
      ...profile,
      created_at: new Date().toISOString(),
    });
    this._saveProfiles();
    return profile;
  }

  /**
   * Update a VPS profile
   */
  updateVpsProfile(vps_id, updates) {
    const profile = this.getVpsProfile(vps_id);
    if (!profile) {
      throw new Error('VPS profile not found');
    }
    Object.assign(profile, updates, { updated_at: new Date().toISOString() });
    this._saveProfiles();
    return profile;
  }

  /**
   * Remove a VPS profile
   */
  removeVpsProfile(vps_id) {
    const index = this.profiles.findIndex(p => p.id === vps_id);
    if (index === -1) {
      throw new Error('VPS profile not found');
    }
    this.profiles.splice(index, 1);
    this._saveProfiles();
  }

  /**
   * Get config directory path (for testing)
   */
  getConfigDir() {
    return CONFIG_DIR;
  }
}

module.exports = ConfigStore;
