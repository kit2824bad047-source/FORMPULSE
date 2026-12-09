import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getDeliveryLog } from '../../controllers/reminderSettingsController.js';
import ChannelDelivery from '../../models/ChannelDelivery.js';



describe('TEST REMINDER LOG FILTERS', () => {
  let req, res;

  beforeEach(() => {
    vi.clearAllMocks();
    req = { query: {} };
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn()
    };
    
    // Mock basic implementations for DB methods
    const mockFind = vi.fn().mockReturnValue({
      populate: vi.fn().mockReturnThis(),
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([])
    });
    
    vi.spyOn(ChannelDelivery, 'find').mockImplementation(mockFind);
    vi.spyOn(ChannelDelivery, 'countDocuments').mockResolvedValue(0);
  });

  it('Applies status, channel, and pagination filters correctly', async () => {
    req.query = {
      type: 'auto',
      status: 'failed',
      channel: 'email',
      page: '2',
      limit: '10'
    };

    await getDeliveryLog(req, res);

    expect(ChannelDelivery.find).toHaveBeenCalledWith(expect.objectContaining({
      status: 'failed'
    }));
    
    // Check pagination logic (skip 10)
    const mockChain = ChannelDelivery.find();
    expect(mockChain.skip).toHaveBeenCalledWith(10);
    expect(mockChain.limit).toHaveBeenCalledWith(10);
  });
});
