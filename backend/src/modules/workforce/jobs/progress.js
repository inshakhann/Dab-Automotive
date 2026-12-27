module.exports = status => ({
  Pending:'Received', Assigned:'Received', 'In-Repair':'In Repair',
  'Quality-Check':'Quality Check', Completed:'Ready'
})[status] || status;
