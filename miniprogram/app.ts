App<IAppOption>({
  globalData: {},

  onLaunch() {

    wx.cloud.init({
      env: 'cloud1-d4gwvinxje3bafbe2',
      traceUser: true
    })

  }
})