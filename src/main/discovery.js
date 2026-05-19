/**
 * Discovers and manages Hermes agents on remote Orgo VPS instances
 */
class DiscoveryEngine {
  constructor() {
    this.cache = new Map(); // vps_id → { agents, timestamp }
    this.cacheTTL = 30000; // 30 seconds
  }

  /**
   * Discover agents on a VPS
   * @param {SSHManager} sshManager
   * @param {string} vps_id
   * @returns {Promise<Array>} Array of agent objects
   */
  async discover(sshManager, vps_id) {
    try {
      // Try primary path: metadata.json files
      const agents = await this._discoverViaMetadata(sshManager, vps_id);

      if (agents && agents.length > 0) {
        this._updateCache(vps_id, agents);
        return agents;
      }

      // Fallback to process-based discovery
      console.warn(`[Discovery] Metadata discovery failed for ${vps_id}, falling back to process discovery`);
      const processAgents = await this._discoverViaProcess(sshManager, vps_id);
      this._updateCache(vps_id, processAgents);
      return processAgents;
    } catch (error) {
      console.error(`[Discovery] Error discovering agents on ${vps_id}:`, error.message);
      // Return cached agents if available
      const cached = this._getCache(vps_id);
      if (cached) {
        return cached;
      }
      throw error;
    }
  }

  /**
   * Discover agents via metadata.json files
   */
  async _discoverViaMetadata(sshManager, vps_id) {
    try {
      const command = `find ~/.agents -type d -name "agent-*" -exec cat {}/metadata.json \\; 2>/dev/null`;
      const output = await sshManager.exec(vps_id, command, 5000);

      if (!output || output.trim() === '') {
        return [];
      }

      // Parse JSON objects from output
      const agents = [];
      const lines = output.trim().split('\n');

      for (const line of lines) {
        if (line.trim()) {
          try {
            const metadata = JSON.parse(line);
            // Validate required fields
            if (metadata.id && metadata.name && metadata.role && metadata.created_at) {
              agents.push({
                id: metadata.id,
                name: metadata.name,
                role: metadata.role,
                created_at: metadata.created_at,
                status: 'unknown', // Will be updated by polling
                last_updated: new Date().toISOString(),
              });
            }
          } catch (parseError) {
            console.warn(`[Discovery] Failed to parse agent metadata:`, parseError.message);
          }
        }
      }

      return agents;
    } catch (error) {
      throw new Error(`Metadata discovery failed: ${error.message}`);
    }
  }

  /**
   * Discover agents via process inspection
   */
  async _discoverViaProcess(sshManager, vps_id) {
    try {
      const command = `ps aux | grep -i hermes | grep -v grep | awk '{print $NF}'`;
      const output = await sshManager.exec(vps_id, command, 5000);

      if (!output || output.trim() === '') {
        return [];
      }

      const agents = [];
      const lines = output.trim().split('\n');
      let agentIndex = 1;

      for (const line of lines) {
        if (line.trim()) {
          agents.push({
            id: `agent-proc-${agentIndex}`,
            name: `Hermes Agent ${agentIndex}`,
            role: 'unknown',
            created_at: new Date().toISOString(),
            status: 'unknown',
            last_updated: new Date().toISOString(),
            discovery_method: 'process', // Mark as low-confidence
          });
          agentIndex++;
        }
      }

      return agents;
    } catch (error) {
      console.error(`[Discovery] Process-based discovery failed:`, error.message);
      return [];
    }
  }

  /**
   * Get cached agents for a VPS
   */
  _getCache(vps_id) {
    const cached = this.cache.get(vps_id);
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached.agents;
    }
    this.cache.delete(vps_id);
    return null;
  }

  /**
   * Update cache for a VPS
   */
  _updateCache(vps_id, agents) {
    this.cache.set(vps_id, {
      agents,
      timestamp: Date.now(),
    });
  }

  /**
   * Clear cache
   */
  clearCache(vps_id) {
    this.cache.delete(vps_id);
  }

  /**
   * Clear all caches
   */
  clearAllCaches() {
    this.cache.clear();
  }
}

module.exports = DiscoveryEngine;
