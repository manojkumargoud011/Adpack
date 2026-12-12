const { runBenchmarkSuite } = require('../algorithms/benchmark');
const { AppError } = require('./catalogService');

function createBenchmarkService(store) {
  return {
    async run(payload = {}) {
      const campaignCounts = Array.isArray(payload.campaignCounts) && payload.campaignCounts.length > 0
        ? payload.campaignCounts.map((n) => Math.round(Number(n)))
        : [10, 20, 30];

      for (const count of campaignCounts) {
        if (!Number.isInteger(count) || count <= 0 || count > 60) {
          throw new AppError('Each campaignCount must be an integer between 1 and 60.', 400);
        }
      }

      const seed = payload.seed !== undefined ? Math.round(Number(payload.seed)) : 42;
      const repetitions =
        payload.repetitions !== undefined ? Math.round(Number(payload.repetitions)) : 10;

      if (!Number.isInteger(repetitions) || repetitions < 1 || repetitions > 50) {
        throw new AppError('repetitions must be an integer between 1 and 50.', 400);
      }

      const report = runBenchmarkSuite({
        campaignCounts,
        seed,
        repetitions,
        includeMandatoryExample: payload.includeMandatoryExample ?? true,
      });

      const saved = await store.create('benchmarkResults', report);
      return saved;
    },

    async listResults() {
      return store.find('benchmarkResults');
    },
  };
}

module.exports = {
  createBenchmarkService,
};
