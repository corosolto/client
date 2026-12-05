export function privacyIndexedDB(schedule = run => Promise.resolve().then(run)) {
  return {
    open() {
      const request = {
        result: {
          close() {},
          transaction(store, mode) {
            if (store !== 'lock' || mode !== 'readwrite') throw new Error('Invalid privacy lock');
            const transaction = {
              abort() {},
              objectStore() {
                return {
                  get() {
                    return {
                      set onsuccess(run) {
                        schedule(run).catch(error => {
                          transaction.error = error;
                          transaction.onabort?.();
                        });
                      },
                    };
                  },
                };
              },
            };
            return transaction;
          },
        },
      };
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  };
}
