
'''
repo : https://github.com/openmarmot/twe

notes :
'''


#import built in modules

#import custom packages
import engine.math_2d
import random



class AIBuilding():
    def __init__(self, owner):
        self.owner=owner
        self.show_interior=False
        self.show_interior_distance=500

        self.time_since_vis_update=6
        self.vis_update_interval=random.uniform(1,2)
    #---------------------------------------------------------------------------
    def update(self):
        ''' overrides base update '''

        time_passed=self.owner.world.time_passed_seconds
        self.time_since_vis_update+=time_passed

        if self.time_since_vis_update>self.vis_update_interval :
            self.time_since_vis_update=0
            # check distance to player
            b=engine.math_2d.get_distance(self.owner.world_coords,self.owner.world.player.world_coords)
            if b<self.show_interior_distance:
                # show the inside
                self.owner.image_index=1
                self.owner.reset_image=True
                self.owner.render_level=1
            else:
                # show the outside
                self.owner.image_index=0
                self.owner.reset_image=True
                self.owner.render_level=6


    #---------------------------------------------------------------------------
    def event_collision(self,event_data):
        if event_data.is_projectile:
            engine.world_builder.spawn_object(self.owner.world,event_data.world_coords,'dirt',True)
        elif event_data.is_grenade:
            print('The mighty building laughs at your puny grenade')


    #---------------------------------------------------------------------------
    def handle_event(self, EVENT, event_data):
        ''' overrides base handle_event'''
        # EVENT - text describing event
        # event_data - most likely a world_object but could be anything

        if EVENT=='add_inventory':
            pass
        elif EVENT=='collision':
            self.event_collision(event_data)
        else:
            print('Error: '+self.owner.name+' cannot handle event '+EVENT)
