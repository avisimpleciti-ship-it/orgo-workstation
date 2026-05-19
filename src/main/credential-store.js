const keytar = require('keytar');

const SERVICE_NAME = 'orgo-workstation';

/**
 * Manages secure storage of SSH credentials using OS keychains
 */
class CredentialStore {
  /**
   * Save a credential to the OS keychain
   * @param {string} account - unique account identifier (e.g., "vps-123:ssh-key" or "vps-123:password")
   * @param {string} type - credential type ("ssh-key-path" or "password")
   * @param {string} value - the credential value
   */
  async saveCredential(account, type, value) {
    try {
      const fullAccount = `${account}:${type}`;
      await keytar.setPassword(SERVICE_NAME, fullAccount, value);
    } catch (error) {
      console.error('Error saving credential:', error);
      throw new Error(`Failed to save credential: ${error.message}`);
    }
  }

  /**
   * Retrieve a credential from the OS keychain (async)
   * @param {string} account - unique account identifier
   * @param {string} type - credential type ("ssh-key-path" or "password")
   * @returns {Promise<string|null>} credential value or null if not found
   */
  async getCredential(account, type) {
    try {
      const fullAccount = `${account}:${type}`;
      const password = await keytar.getPassword(SERVICE_NAME, fullAccount);
      return password || null;
    } catch (error) {
      console.error('Error retrieving credential:', error);
      throw new Error(`Failed to retrieve credential: ${error.message}`);
    }
  }

  /**
   * Retrieve a credential from cache (set by SSHManager after loading from keychain)
   */
  getFromCache(account, type) {
    const key = `${account}:${type}`;
    if (!this._cache) {
      this._cache = new Map();
    }
    return this._cache.get(key) || null;
  }

  /**
   * Store credential in cache (called by SSHManager after retrieving from keychain)
   */
  setCache(account, type, value) {
    const key = `${account}:${type}`;
    if (!this._cache) {
      this._cache = new Map();
    }
    this._cache.set(key, value);
  }

  /**
   * Clear cache entry
   */
  clearCache(account, type) {
    if (!this._cache) return;
    const key = `${account}:${type}`;
    this._cache.delete(key);
  }

  /**
   * Clear all cache
   */
  clearAllCache() {
    this._cache = new Map();
  }

  /**
   * Delete a credential from the OS keychain
   * @param {string} account - unique account identifier
   * @param {string} type - credential type
   */
  async deleteCredential(account, type) {
    try {
      const fullAccount = `${account}:${type}`;
      const result = await keytar.deletePassword(SERVICE_NAME, fullAccount);
      if (!result) {
        console.warn(`Credential not found for deletion: ${fullAccount}`);
      }
    } catch (error) {
      console.error('Error deleting credential:', error);
      throw new Error(`Failed to delete credential: ${error.message}`);
    }
  }

  /**
   * List all stored credentials (for debugging)
   */
  async listCredentials() {
    try {
      const credentials = await keytar.findCredentials(SERVICE_NAME);
      return credentials.filter(c => c.account.startsWith('vps-'));
    } catch (error) {
      console.error('Error listing credentials:', error);
      return [];
    }
  }
}

module.exports = CredentialStore;
