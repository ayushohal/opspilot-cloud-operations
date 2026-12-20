async function recordActivity(db, actor, action, entityType, entity, session) {
  await db.collection('activity_logs').insertOne({
    actorId: actor._id, actorName: actor.name, action, entityType,
    entityId: entity._id, entityName: entity.title ?? entity.name ?? entity.serviceName,
    createdAt: new Date(),
  }, { session });
}

const transact = (client, work) => client.withSession(session => session.withTransaction(() => work(session)));

module.exports = { recordActivity, transact };
