from typing import Dict, List
from fastapi import WebSocket


class GroupConnectionManager:
    def __init__(self):
        self.active_rooms: Dict[str, List[WebSocket]] = {}

    async def connect(self, group_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active_rooms.setdefault(group_id, []).append(websocket)

    def disconnect(self, group_id: str, websocket: WebSocket):
        if group_id in self.active_rooms and websocket in self.active_rooms[group_id]:
            self.active_rooms[group_id].remove(websocket)

    async def broadcast(self, group_id: str, message: dict):
        for connection in list(self.active_rooms.get(group_id, [])):
            await connection.send_json(message)


ws_manager = GroupConnectionManager()
